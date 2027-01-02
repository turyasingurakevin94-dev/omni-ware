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
  /* E-8-1 (the last item of a count is counted, so Send opens) is walked by store-flows.cjs `shelf`, ten at a time. */
  /* F1-1: the Store's "We need more" is a row on the Buyer's Today; Buy puts it on the next trip as the shelf's line. */
  async 'F1-1 shelf buy'(br, base, check) {
    const ctx = await br.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block' });
    await ctx.route((u) => !u.href.startsWith(base), (r) => r.fulfill({ status: 204, body: '' }));
    const p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e)));
    const text = async () => (await p.locator('body').innerText()).replace(/\n+/g, ' | ');
    await p.goto(`${base}/buyer.html?demo&state=empty&shelf=1`, { waitUntil: 'load' }); await p.waitForTimeout(2200);
    let s = await text();
    check(/Needs you \| 1 job/.test(s) && /Ridge cap 3 m \| Musa: we’re out · about 20 pcs \| Buy ›/.test(s), `the ask is a row on Today, not "Nothing waits on you" (${s.slice(120, 330)})`);
    await p.getByText('Buy ›').first().click(); await p.waitForTimeout(800);
    s = await text();
    check(/Namanve Sheets/.test(s) && /Cash on the trip \| 480,000/.test(s) && /Buy 20 · next trip/.test(s) && /Not now/.test(s), 'the sheet: the cheapest supplier, how many, the cash, Buy or Not now');
    await shot(p, 'F1-1-the-ask-sheet');
    await p.getByRole('button', { name: /^More / }).first().click(); await p.waitForTimeout(200);
    check(/Buy 21 · next trip/.test(await text()) && /504,000/.test(await text()), 'one more: Buy 21, 504,000');
    await p.getByRole('button', { name: /^Fewer / }).first().click();
    await p.getByText(/^Buy 20/).click(); await p.waitForTimeout(1500);
    s = await text();
    check(/Musa is told/.test(s) && /Trip · Namanve/.test(s) && /480,000/.test(s) && !/Buy ›/.test(s), 'bought: Musa is told, the ask is gone, the next trip has the stop');
    await p.getByText(/Trip ·/).first().click(); await p.waitForTimeout(1000);
    s = await text();
    check(/Namanve Sheets \| 1 line \| Shelf \| 480,000/.test(s), `the plan names the line "Shelf" where an order number is (${s.slice(60, 200)})`);
    check(errs.length === 0, `no page errors (${errs.slice(0, 2).join(' | ')})`);
    await shot(p, 'F1-1-on-the-trip-plan');
    await ctx.close();
  },
  /* A5-3, A5-4: at the counter a tap on a line's price opens the price, and the first digit replaces it (15,000 over 15,370 read 115,000). */
  async 'A5 their price'(br, base, check) {
    const ctx = await br.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block' });
    await ctx.route((u) => !u.href.startsWith(base), (r) => r.fulfill({ status: 204, body: '' }));
    const p = await ctx.newPage();
    await p.goto(`${base}/sales.html?demo`, { waitUntil: 'load' }); await p.waitForTimeout(2000);
    await p.locator('a.ow-plus').tap(); await p.waitForTimeout(700);
    await p.getByText('Counter sale').first().tap(); await p.waitForTimeout(1500);
    await p.getByLabel('Add one Cement · Hima 50kg').tap(); await p.getByLabel('Add one Wood glue · 1L').tap(); await p.waitForTimeout(700);
    await p.locator('.ow-line .ow-pchip').first().tap(); await p.waitForTimeout(500);
    const f = p.locator('.kc-pfield input');
    check(await f.count() === 1, 'one tap on the price opens the price');
    const was = await f.inputValue(), box = await f.boundingBox();
    await p.touchscreen.tap(box.x + 22, box.y + box.height / 2); await p.waitForTimeout(250);
    await p.keyboard.type('15000'); await p.waitForTimeout(250);
    check((await f.inputValue()) === '15,000', `typed 15000 over ${was}, tapped in its middle: ${await f.inputValue()}`);
    await shot(p, 'A5-their-price');
    await ctx.close();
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
  /* The accessibility pass, Today of each rebuilt app at 360px: every control 44 × 44 or more and named, nothing wider than the phone, text contrast 4.5:1 (3:1 for big text). */
  async 'A11y Today'(br, base, check) {
    for (const app of ['sales', 'buyer', 'store', 'manager', 'sourcing', 'accounts', 'supplier', 'owner']) {
      const ctx = await br.newContext({ viewport: { width: L.W, height: L.H }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block' });
      await ctx.route((u) => !u.href.startsWith(base), (r) => r.fulfill({ status: 204, body: '' }));
      const p = await ctx.newPage();
      await p.goto(`${base}/${app}.html?demo`, { waitUntil: 'load' });
      await p.waitForTimeout(3000);
      const m = await p.evaluate(MEASURE);
      check(m.n > 3 && m.smallN === 0 && m.noname.length === 0 && !m.wide, `${app}: ${m.n} controls, all 44 × 44 or more and named, nothing wider than 360 (${m.small.concat(m.noname).join('; ')})`);
      // A label only a screen reader hears (same ink as its ground, ratio 1) is not text to read.
      const low = (await p.evaluate(CONTRAST)).filter((x) => x[1] > 1.05);
      check(low.length === 0, `${app}: text contrast holds (${low.map((x) => x.join(' ')).join('; ')})`);
      await ctx.close();
    }
  },
};

const MEASURE = () => {
      const vis = (e) => { const b = e.getBoundingClientRect(), s = getComputedStyle(e); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
      const name = (e) => (e.getAttribute('aria-label') || e.innerText || e.getAttribute('title') || e.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      const els = [...document.querySelectorAll('button, a[href], [role=button], input, select, textarea')].filter(vis);
      const small = [], noname = [];
      els.forEach((e) => { const b = e.getBoundingClientRect(); if (b.width < 44 || b.height < 44) small.push(`${name(e) || e.className} ${Math.round(b.width)}x${Math.round(b.height)}`); if (!name(e)) noname.push(e.tagName + '.' + String(e.className).slice(0, 30)); });
      return { n: els.length, small: small.slice(0, 8), smallN: small.length, noname: noname.slice(0, 5), wide: document.documentElement.scrollWidth > 360, lang: document.documentElement.lang, title: document.title };
    };
const CONTRAST = () => {
      const rgb = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] == null ? 1 : m[3] }; };
      const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
      const bgOf = (e) => { const stack = []; for (let n = e; n; n = n.parentElement) { const s = getComputedStyle(n); if (s.backgroundImage && s.backgroundImage.includes('gradient')) { stack.push({ r: 22, g: 32, b: 60, a: 1 }); break; } const c = rgb(s.backgroundColor); if (c.a > 0) { stack.push(c); if (c.a === 1) break; } } let base = { r: 247, g: 245, b: 242, a: 1 }; if (stack.length && stack[stack.length - 1].a === 1) base = stack.pop(); return stack.reverse().reduce((b, t) => over(t, b), base); };
      const out = new Map();
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let t = w.nextNode(); t; t = w.nextNode()) {
        const txt = t.nodeValue.trim(); if (!txt) continue; const e = t.parentElement; const b = e.getBoundingClientRect(); const s = getComputedStyle(e);
        if (!b.width || !b.height || s.visibility === 'hidden' || b.top > 800 || b.bottom < 0 || e.closest('[aria-hidden=true]')) continue;
        const fg0 = rgb(s.color), bg = bgOf(e), fg = over({ ...fg0, a: fg0.a * Number(s.opacity || 1) }, bg);
        const l1 = lum(fg), l2 = lum(bg), cr = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const size = parseFloat(s.fontSize), big = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
        if (cr < (big ? 3 : 4.5)) out.set(txt.slice(0, 28) + ' @' + size, Math.round(cr * 100) / 100);
      }
      return [...out.entries()].slice(0, 10);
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
