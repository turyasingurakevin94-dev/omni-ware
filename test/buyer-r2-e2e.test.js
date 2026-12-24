#!/usr/bin/env node
'use strict';
/*
 * Ruth's answers (docs/audit/buyer/MANAGER-HANDOVER.md) on the demo at 360 × 780, against the board
 * docs/canvas/buyer/R2Answers:
 *
 *   B-2  the handed-in trip: "Musa’s check-in differs", then "Ruth took Musa’s check-in · 15:20" with the squares
 *   B-3  the carton card on the plan: Ask Ruth → Waiting · Ruth; Shelf part OK joins the stop; Order only; offline
 *   B-4  Tell Ruth why: you ≠ Musa, three reasons, Send to Ruth → Sent · Ruth decides; offline Sends when back
 *   B-5  Cancelled · Ruth on the order; off To ask and the trip
 *
 * This test reads the built buyer.html. Needs Playwright with Chromium. Run: node test/buyer-r2-e2e.test.js
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

let chromium;
try { ({ chromium } = require('playwright')); } catch (_e) { console.log('skip: playwright is not installed'); process.exit(0); }

const t = createReporter('buyer r2 e2e');
const PAGE = 'file://' + path.join(ROOT, 'buyer.html');
const shot = (p, name) => p.screenshot({ path: path.join(require('os').tmpdir(), `buyer-r2-${name}.png`), fullPage: true }).catch(() => {});

async function open(b, q) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/wa\.me|api\.whatsapp\.com/, (r) => r.abort());
  await p.goto(PAGE + q);
  await p.waitForTimeout(900);
  return {
    p, errors,
    btn: (name) => p.getByRole('button', { name, exact: true }).first(),
    async tap(name) { await p.getByRole('button', { name, exact: true }).first().click(); await p.waitForTimeout(600); },
    text: async () => (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' '),
    async clean(step) {
      const r = await p.evaluate(() => ({
        struck: [...document.querySelectorAll('body *')].filter((e) => e.offsetParent && getComputedStyle(e).textDecorationLine.includes('line-through')).map((e) => e.textContent.trim().slice(0, 30)),
        wide: document.documentElement.scrollWidth > 361,
      }));
      t.check(!r.struck.length, `${step}: no struck text ${r.struck.join(' | ')}`);
      t.check(!r.wide, `${step}: no sideways scroll at 360 px`);
    },
  };
}

(async () => {
  const b = await chromium.launch();
  try {
    /* ---- B-2 · the handed-in trip ---- */
    let s = await open(b, '?demo&state=in');
    await s.p.getByRole('link', { name: /^The trip/ }).first().click(); await s.p.waitForTimeout(600);
    let txt = await s.text();
    t.check(/Handed in 14:40 · 3 stops · 3 orders/.test(txt) && /Musa’s check-in differs 15:05/.test(txt) && /PVC pipe 4 in · Owino 12 ≠ 11/.test(txt), 'B-2: the handed-in trip: Musa’s check-in differs 15:05 · PVC pipe 4 in · Owino 12 ≠ 11');
    await s.clean('B-2 differs');
    await shot(s.p, 'differs');
    s = await open(b, '?demo&state=taken');
    await s.p.getByRole('link', { name: /^The trip/ }).first().click(); await s.p.waitForTimeout(600);
    txt = await s.text();
    t.check(/Ruth took Musa’s check-in 15:20/.test(txt) && /−45,000 at cost/.test(txt) && /the shelf has 11 you said 12/.test(txt), 'B-2: Ruth took Musa’s check-in 15:20 · −45,000 at cost · the shelf has 11, you said 12');
    t.check(await s.p.locator('.ow-b-ck-sq i').count() === 12 && await s.p.locator('.ow-b-ck-sq i.on').count() === 11, 'B-2: 11 of 12 squares');
    t.check(/Musa counted .*You say why .*Ruth decides/.test(txt) && /Back to Today/.test(txt), 'B-2: the three steps, Back to Today');
    await s.clean('B-2 taken');
    await shot(s.p, 'taken');
    t.check(!s.errors.length, `no page errors (B-2) ${s.errors.join('; ')}`);
  } finally { await b.close(); }
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
