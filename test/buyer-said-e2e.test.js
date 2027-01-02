#!/usr/bin/env node
'use strict';
/*
 * What suppliers say in their app, on the demo at 360 × 780, against the board docs/canvas/supplier-shop-side (Buyer):
 * Short and Find 20, New price and Take it (saving, refused, kept with no signal), Replies line by line, Ask in the
 * app with no WhatsApp, Ready at the stops, Not right put right, left, or past putting right.
 *
 * This test reads the built buyer.html. Needs Playwright with Chromium. Run: node test/buyer-said-e2e.test.js
 */
const path = require('path');
const { ROOT, createReporter } = require('./_extract');

let chromium;
try { ({ chromium } = require('playwright')); } catch (_e) { console.log('skip: playwright is not installed'); process.exit(0); }

const t = createReporter('buyer: what suppliers say, on the phone');
const PAGE = 'file://' + path.join(ROOT, 'buyer.html');

/** The demo with one write refused, or slow. */
function change([kind, how]) {
  let v;
  Object.defineProperty(window, 'owBuyerDemo', {
    configurable: true,
    get() { return v; },
    set(x) { v = { ...x, buyerDemo: (q, o) => { const d = x.buyerDemo(q, o), was = d[kind]; d[kind] = async (...a) => { if (how === 'slow') await new Promise((r) => setTimeout(r, 1500)); else { const e = new Error(how); e.kind = 'refused'; throw e; } return was(...a); }; return d; } }; },
  });
}

(async () => {
  const b = await chromium.launch();
  const open = async (q, changed) => {
    const ctx = await b.newContext({ viewport: { width: 360, height: 780 } }), p = await ctx.newPage(), errors = [], wa = [];
    p.on('pageerror', (e) => errors.push(e.message));
    ctx.on('page', (x) => wa.push(x.url()));
    if (changed) await p.addInitScript(change, changed);
    await p.goto(PAGE + q); await p.waitForTimeout(900);
    const text = async () => (await p.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
    return {
      p, wa, text, has: async (re, msg) => { const x = await text(); t.check(re.test(x), re.test(x) ? msg : `${msg}: ${x.slice(0, 700)}`); },
      tap: async (name, wait = 600) => { await p.getByRole('button', { name }).first().click({ timeout: 5000 }); await p.waitForTimeout(wait); },
      async clean(step) {
        const r = await p.evaluate(() => {
          const seen = [...document.querySelectorAll('body *')].filter((e) => e.offsetParent);
          return {
            struck: seen.some((e) => getComputedStyle(e).textDecorationLine.includes('line-through')), wide: document.documentElement.scrollWidth > 361,
            small: seen.filter((e) => /ow-b-said|ow-b-replies-said|ow-b-orders-has/.test(e.className) && e.childNodes.length && parseFloat(getComputedStyle(e).fontSize) < 12).length,
            low: [...document.querySelectorAll('.ow-b-today-pill, .ow-b-said-other, .ow-b-replies-said')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 44).length,
          };
        });
        t.check(!r.struck && !r.wide && !r.small && !r.low && !errors.length, `${step}: nothing struck, wider than the phone, under 12px or a tap under 44px ${JSON.stringify(r)} ${errors.join('; ')}`);
      },
    };
  };
  try {
    let s = await open('?demo&state=answers');
    await s.has(/3 jobs.*Iron sheet G28 40 of 60 Namanve · 09:17 Find 20 Ridge cap 3 m 24,000 → 27,000 Namanve · 09:17 Take it Y12 rebar 12 m Kiseka said no/, 'Today: Short, New price, then Not found');
    await s.clean('Today');
    await s.tap(/^Find 20/);
    await s.has(/Iron sheet G28 20 more of 60 Short · 09:17 .*Namanve has Their app · 09:17 40 of 60 Katwe Fabricators 39,000 .*Buy 20 .*Slide to remove 20/, 'Find 20: what Namanve has, who can bring the rest');
    await s.clean('Find 20');
    await s.tap(/^Buy 20/);
    await s.has(/20 from Katwe Undo/, 'Buy 20: done, with Undo');
    t.check(!s.wa.length, 'Katwe is in the app: WhatsApp does not open');
    await s.tap(/^Undo/);
    await s.has(/Find 20/, 'Undo: the 20 wait again');

    await s.p.locator('[aria-label*="Open Replies"]').first().click(); await s.p.waitForTimeout(500);
    await s.has(/New price Out/, 'Replies: the no is Out');
    await s.tap(/^Answered, 4$/);
    await s.has(/Namanve Sheets Their app · 09:17 Iron sheet G28 Short · 40 of 60 Ridge cap 3 m 24,000 → 27,000 Kiseka Steel Their app · 09:15 Y12 rebar 12 m Out Owino · Nakawa Yes · same/, 'Answered: each supplier line by line, all the same in one');
    await s.clean('Replies');

    s = await open('?demo&app=1');
    await s.has(/Namanve Sheets 3 lines · 2 orders In the app Ask/, 'To ask: who is in the app');
    await s.clean('In the app');
    await s.tap(/^Ask Namanve Sheets in their app/, 1200);
    await s.has(/4 jobs/, 'the same Ask, one tap');
    t.check(!s.wa.length, 'and WhatsApp does not open');

    s = await open('?demo&state=answers', ['takePrice', 'slow']);
    await s.tap(/^Take Namanve/, 300);
    t.check(await s.p.locator('.ow-b-today-pill[aria-busy=true][aria-label="Saving"]').count() === 1, 'Take it: the ring turns on the button, Saving');
    t.check(await s.p.getByRole('button', { name: /^Find 20/ }).isDisabled(), 'the other rows wait meanwhile');
    await s.p.waitForTimeout(2200);
    await s.has(/Took it · Ridge cap 3 m.*Ruth decides/, 'taken: over the selling price, Ruth decides');
    s = await open('?demo&state=answers', ['takePrice', 'Namanve changed it. Look again']);
    await s.tap(/^Take Namanve/);
    await s.has(/Not saved · Namanve changed it\. Look again.*Try again/, 'refused: why, and Try again');
    await s.clean('refused');
    s = await open('?demo&state=answers&offline=1');
    await s.tap(/^Take Namanve/);
    await s.has(/24,000 → 27,000 Namanve · 09:17 Waiting to send/, 'no signal: kept, Waiting to send');
    t.check(!(await s.p.getByRole('button', { name: /^Take Namanve/ }).count()), 'and not to be tapped twice');
    await s.clean('kept');

    s = await open('?demo&state=trip');
    await s.p.getByRole('button', { name: /trip/i }).first().click(); await s.p.waitForTimeout(700);
    await s.has(/Cement 50 kg.*Ready 20 of 20 .*Got it all.*Namanve Sheets 2 lines · #0550 · #0552 Ready 56 of 60/, 'the trip: Ready at this stop and at the last');
    await s.clean('Ready');

    s = await open('?demo&state=notright');
    await s.has(/2 jobs Namanve Sheets Not right: how many\? You took 56 · Iron sheet G28 Their app · 14:10 Correct Leave it/, 'Not right, first under Needs you');
    await s.clean('Not right');
    await s.tap(/^Correct/);
    t.check(await s.p.getByRole('button', { name: 'Correct to 56' }).isDisabled(), 'nothing changed: nothing to correct');
    await s.tap(/^More Iron sheet G28 for #0552/, 100); await s.tap(/^More Iron sheet G28 for #0552/, 100);
    await s.clean('Correct');
    await s.tap(/^Correct to 58/);
    await s.has(/Corrected to 58 Namanve sees it/, 'Correct to 58');
    t.check(!/Not right/.test(await s.text()), 'and it is off Needs you');
    s = await open('?demo&state=notright');
    await s.tap(/^Leave it/);
    await s.has(/Left as it was/, 'Leave it: one tap');
    for (const [k, re] of [['counted', /The Store counted it in/], ['money', /Not right: how much\? Call to settle it/]]) {
      s = await open(`?demo&state=notright&shut=${k}`);
      await s.has(re, `${k}: why it cannot be corrected`);
      t.check(!(await s.p.getByRole('button', { name: /^Correct/ }).count()) && await s.p.getByRole('link', { name: /^Call Namanve/ }).count() === 1, `${k}: Call or Leave it only`);
      await s.clean(k);
    }
  } catch (e) { t.check(false, e.stack); }
  await b.close();
  process.exit(t.done() ? 1 : 0);
})();
