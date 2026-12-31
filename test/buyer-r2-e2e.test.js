#!/usr/bin/env node
'use strict';
/*
 * Ruth's answers (docs/audit/buyer/MANAGER-HANDOVER.md) on the demo at 360 × 780, against the board
 * docs/canvas/buyer/R2Answers:
 *
 *   B-2  the handed-in trip: "Musa’s check-in differs", then "Ruth took Musa’s check-in · 15:20" with the squares
 *   B-3  the carton card on the plan: Ask Ruth → Waiting · Ruth; Shelf part OK joins the stop; Order only; offline
 *   B-4  Tell Ruth why: you ≠ Musa, three reasons, Send to Ruth → Sent · Ruth decides; offline Sends when back
 *   B-5  Cancelled · Ruth on the order; off To ask and the trip; Kept · Ruth back at its stage
 *   B-1  a tapped push (the demo's &push=…) opens what Ruth answered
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

/** The demo, with one write refused by the "server" (the error state). */
function refuse(kind) {
  let v;
  Object.defineProperty(window, 'owBuyerDemo', {
    configurable: true,
    get() { return v; },
    set(x) { v = { ...x, buyerDemo: (q, o) => { const d = x.buyerDemo(q, o); return { ...d, [kind]: async () => { const e = new Error('Refused by the server'); e.kind = 'refused'; throw e; } }; } }; },
  });
}

async function open(b, q, refused) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/wa\.me|api\.whatsapp\.com/, (r) => r.abort());
  if (refused) await p.addInitScript(refuse, refused);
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
    t.check(await s.p.locator('.ow-b-ck-sq, .ow-b-ck-bar').count() === 0, 'B-2: the count is a number, not squares or a bar (Kevin, 31 Dec 2026)');
    t.check(/Musa counted .*You say why .*Ruth decides/.test(txt) && /Back to Today/.test(txt), 'B-2: the three steps, Back to Today');
    await s.clean('B-2 taken');
    await shot(s.p, 'taken');
    t.check(!s.errors.length, `no page errors (B-2) ${s.errors.join('; ')}`);

    /* ---- B-3 · the carton card on the plan ---- */
    const plan = async (q, refused) => {
      const x = await open(b, q, refused);
      await x.p.getByRole('link', { name: /^The trip/ }).first().click(); await x.p.waitForTimeout(600);
      await x.p.getByRole('button', { name: /^Stop 2, Owino Plumbing/ }).first().click(); await x.p.waitForTimeout(300);
      return x;
    };
    s = await plan('?demo&state=carton');
    txt = await s.text();
    t.check(/Owino Plumbing 2 lines #0553 541,500/.test(txt) && /A carton for the shelf\? · Ruth decides Wall plugs only cartons of 200 1 for #0553 1,500 199 for the shelf 298,500 · ~14 months Ask Ruth/.test(txt), 'B-3: the card: A carton for the shelf? · Ruth decides · only cartons of 200 · 1 for #0553 · 199 for the shelf 298,500 · ~14 months · Ask Ruth');
    t.check(await s.p.locator('.ow-b-ctn-bar i').count() === 2, 'B-3: one bar, the order part and the shelf part');
    await s.clean('B-3 ask');
    await shot(s.p, 'carton-ask');
    await s.btn('Ask Ruth').click(); await s.p.waitForTimeout(80);
    t.check(/Asking…/.test(await s.text()), 'B-3: Asking… while it goes');
    await s.p.waitForTimeout(700);
    txt = await s.text();
    t.check(/Waiting · Ruth Asked · 11:15/.test(txt) && /Ruth sees: A carton for the shelf\?/.test(txt) && !/Ask Ruth/.test(txt), 'B-3: then Waiting · Ruth · Asked · 11:15; Ruth sees: A carton for the shelf?');
    t.check(/Owino Plumbing 2 lines #0553 541,500/.test(txt), 'B-3: waiting, the stop goes on without the shelf part');
    await shot(s.p, 'carton-waiting');
    t.check(!s.errors.length, `no page errors (B-3 ask) ${s.errors.join('; ')}`);

    s = await plan('?demo&state=carton&carton=ok');
    txt = await s.text();
    t.check(/Owino Plumbing 3 lines #0553 840,000/.test(txt) && /Shelf part OK · Ruth 11:32/.test(txt) && /Joins the stop \+298,500/.test(txt), 'B-3: Shelf part OK · Ruth 11:32 · Joins the stop +298,500 · the stop 840,000');
    await s.clean('B-3 ok'); await shot(s.p, 'carton-ok');
    s = await plan('?demo&state=carton&carton=no');
    txt = await s.text();
    t.check(/Order only · Ruth 11:32/.test(txt) && /199 stay unbought/.test(txt) && /Buy 1 box for #0553 1,500/.test(txt) && /if Owino sells only cartons: Not found → another supplier/.test(txt), 'B-3: Order only · 199 stay unbought · Buy 1 box for #0553 · the mono note');
    await s.clean('B-3 no'); await shot(s.p, 'carton-no');

    s = await plan('?demo&state=carton&offline=1');
    await s.btn('Ask Ruth').click(); await s.p.waitForTimeout(800);
    txt = await s.text();
    t.check(/Offline · saved ?1 to send/.test(txt) && /Asks when back/.test(txt), 'B-3: offline: Offline · saved · 1 to send · Asks when back');
    await shot(s.p, 'carton-offline');
    s = await plan('?demo&state=carton', 'askCarton');
    await s.btn('Ask Ruth').click(); await s.p.waitForTimeout(800);
    txt = await s.text();
    t.check(/Not asked Try again/.test(txt) && /Ask Ruth/.test(txt), 'B-3: refused: Not asked · Try again, the card stays');
    await shot(s.p, 'carton-error');

    /* ---- B-4 · Tell Ruth why ---- */
    s = await open(b, '?demo&state=in');
    await s.p.getByRole('link', { name: /^The trip/ }).first().click(); await s.p.waitForTimeout(600);
    await s.tap('Tell Ruth why');
    txt = await s.text();
    t.check(/CHECK-IN · 1 DIFFERS Tell Ruth why Owino Plumbing trip · back 14:40/i.test(txt) && /PVC pipe 4 in 1 × 45,000 .*YOU 12 ≠ .*MUSA 11/.test(txt), 'B-4: the sheet: Check-in · 1 differs · Owino Plumbing trip · back 14:40 · you 12 ≠ Musa 11');
    t.check(/Owino loaded 11 · I counted wrong It fell off or broke on the road I don’t know/.test(txt) && await s.p.getByRole('radio', { name: 'Owino loaded 11 · I counted wrong' }).getAttribute('aria-checked') === 'true', 'B-4: three reasons, the first picked');
    await s.p.getByRole('radio', { name: 'It fell off or broke on the road' }).click(); await s.p.waitForTimeout(150);
    t.check(await s.p.getByRole('radio', { name: 'It fell off or broke on the road' }).getAttribute('aria-checked') === 'true', 'B-4: a reason picked');
    await s.clean('B-4 sheet'); await shot(s.p, 'yardnote');
    await s.btn('Send to Ruth').click(); await s.p.waitForTimeout(80);
    t.check(/Sending…/.test(await s.text()), 'B-4: Sending…');
    await s.p.waitForTimeout(900);
    txt = await s.text();
    t.check(/PVC pipe 4 in 12 ≠ 11 .*Sent · Ruth decides 15:06/.test(txt) && !/Tell Ruth why Owino/.test(txt), 'B-4: the sheet closes; the trip shows Sent · Ruth decides 15:06');
    await shot(s.p, 'yardnote-sent');
    t.check(!s.errors.length, `no page errors (B-4) ${s.errors.join('; ')}`);
    s = await open(b, '?demo&state=in&offline=1');
    await s.p.getByRole('link', { name: /^The trip/ }).first().click(); await s.p.waitForTimeout(600);
    await s.tap('Tell Ruth why');
    await s.btn('Send to Ruth').click(); await s.p.waitForTimeout(900);
    txt = await s.text();
    t.check(/Offline · saved ?sends when back/.test(txt) && /Sends when back/.test(txt), 'B-4: offline: Offline · saved · Sends when back, nothing lost');
    await shot(s.p, 'yardnote-offline');

    /* ---- B-5 · Cancelled · Ruth / Kept · Ruth (opened by Ruth's push: B-1) ---- */
    s = await open(b, '?demo&state=cancelled&push=order.cancelled&id=554');
    txt = await s.text();
    t.check(/Lubowa Builders .*CLIENT PAYS · CANCELLED/i.test(txt) && /Cancelled · Ruth 12:05/.test(txt) && /= 450,000 · Cancelled .*Stopped/.test(txt), 'B-5 · B-1: order.cancelled opens #0554: Cancelled · Ruth 12:05, the line Stopped');
    t.check(/Brian sees: Cancelled/.test(txt) && /Not on To ask Not on the trip/.test(txt) && !/On hold/.test(txt), 'B-5: Brian sees: Cancelled · Not on To ask · Not on the trip · no On hold');
    await s.clean('B-5 cancelled'); await shot(s.p, 'cancelled');
    await s.tap('Close');
    txt = await s.text();
    t.check(!/Lubowa|#0554/.test(txt), 'B-5: Today: #0554 is off To ask and the trip');
    s = await open(b, '?demo&state=kept&push=order.buying&id=554');
    txt = await s.text();
    t.check(/Kept · Ruth 12:05/.test(txt) && /Asked · 10:40/.test(txt) && !/On hold/.test(txt), 'B-5: kept: Kept · Ruth 12:05, back at its stage (Asked · 10:40)');
    await s.clean('B-5 kept'); await shot(s.p, 'kept');
    s = await open(b, '?demo&state=midday&push=order.cancelled&id=999');
    t.check(/Checking|Orders/.test(await s.text()) && await s.p.locator('.ow-b-orders-said').count() === 0, 'B-1: the order gone → Orders');
    s = await open(b, '?demo&state=carton&push=carton.refused&table=restock_buys&id=553');
    t.check(/Plan the trip/.test(await s.text()), 'B-1: carton.refused → the trip plan, where the card is');
    s = await open(b, '?demo&state=taken&push=trip.difference.decided');
    t.check(/Ruth took Musa’s check-in 15:20/.test(await s.text()), 'B-1: trip.difference.decided → the handed-in trip, Ruth’s answer');
    t.check(!s.errors.length, `no page errors (B-5) ${s.errors.join('; ')}`);
  } finally { await b.close(); }
  process.exit(t.done() ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
